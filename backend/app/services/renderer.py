class Renderer:
    def __init__(self, pose, model):
        self.pose = pose
        self.model = model

    def process_frame(self, frame, cloth):
        landmarks = self.pose.get_landmarks(frame)

        # Step 1: Align cloth
        aligned_cloth = self.align_cloth(frame, cloth, landmarks)

        # Step 2: AI try-on
        output = self.model.infer(frame, aligned_cloth)

        return output

    def align_cloth(self, frame, cloth, landmarks):
        # basic placeholder
        return cloth